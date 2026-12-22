import { useApp } from "../../stores/app";
import { items } from "../../routes/items";
import { Badge, Card, Empty } from "../../components/ui";
import { Link } from "react-router-dom";
export function Page({ title }: { title: string }) {
  const d = useApp((s) => s.data)!;
  const dashboard = title === "Dashboard",
    notifications = title === "Notifications";
  const stats = [
    d.members.filter((m) => !m.archived).length,
    d.subscriptionRequests.filter((r) => r.status === "pending").length,
    d.trainers.filter((t) => t.status === "active").length,
    d.plans.filter((p) => p.active).length,
  ];
  return (
    <>
      <div className="eyebrow">FitZone Fitness</div>
      <h1 className="mb-6">{title}</h1>
      {dashboard && (
        <div className="stats">
          {[1, 4, 8, 2].map((index, i) => {
            const [path, , Icon] = items[index];
            return (
              <Link key={path} to={"/admin/" + path}>
                <Card>
                  <Icon className="text-blue-400 mb-5" />
                  <p className="muted">
                    {
                      [
                        "Total members",
                        "Pending requests",
                        "Active trainers",
                        "Available plans",
                      ][i]
                    }
                  </p>
                  <h1>{stats[i]}</h1>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
      {dashboard && <h2 className="mt-8 mb-4 text-xl">Recent notifications</h2>}
      {dashboard || notifications ? (
        d.notifications.length ? (
          <Card>
            {d.notifications
              .slice()
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
              .slice(0, dashboard ? 3 : undefined)
              .map((n) => (
                <div
                  key={n.id}
                  className="flex items-center justify-between gap-3 py-4 border-b border-zinc-800 last:border-none"
                >
                  <div>
                    {n.title}
                    <p className="muted">{n.message}</p>
                  </div>
                  <Badge>{n.read ? "Read" : "Unread"}</Badge>
                </div>
              ))}
          </Card>
        ) : (
          <Empty>No notifications</Empty>
        )
      ) : (
        <Empty>{title} tools will be available in a later phase.</Empty>
      )}
    </>
  );
}

import { useSyncExternalStore, useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  UserPlus,
  Wallet,
  RefreshCw,
  Dumbbell,
  Inbox,
  Banknote,
} from "lucide-react";
import { useApp } from "../../stores/app";
import { analytics } from "../../services/analytics";
import { pkr } from "../../utils/fees";
import { today } from "../../utils/date";
import { WhatsApp } from "../../features/WhatsApp";
import "./dashboard.css";
const colors = [
  "#3b82f6",
  "#22d3ee",
  "#a78bfa",
  "#f59e0b",
  "#22c55e",
  "#f87171",
  "#64748b",
  "#f472b6",
];
const tip = {
  background: "#101014",
  border: "1px solid #353540",
  borderRadius: 10,
};
function Panel({ title, children }: { title: string; children: ReactNode[] }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      {children.length ? children : <p className="muted">No records yet</p>}
    </section>
  );
}
const medium = matchMedia("(min-width:1024px) and (max-width:1439px)");
function onLayout(fn: () => void) {
  medium.addEventListener("change", fn);
  return () => medium.removeEventListener("change", fn);
}
export default function Dashboard() {
  const count = useSyncExternalStore(onLayout, () => medium.matches) ? 6 : 4;
  const d = useApp((s) => s.data!);
  const {
    stats,
    trend,
    categories,
    distribution,
    people,
    payments,
    requests,
    balances,
    trainers,
    expirations,
  } = useMemo(() => analytics(d), [d]);
  const money = (n: unknown) => pkr(Number(n));
  return (
    <div className="dash">
      <div className="eyebrow">
        {d.settings.gymName} · {today()}
      </div>
      <h1>Dashboard</h1>
      <div className="shortcuts">
        {(
          [
            ["members/new", "Add member", UserPlus],
            ["payments", "Record payment", Wallet],
            ["renewals", "Renew membership", RefreshCw],
            ["trainers?new", "Add trainer", Dumbbell],
            ["requests", "Review requests", Inbox],
            ["salaries", "Generate salaries", Banknote],
          ] as const
        ).map(([path, label, Icon]) => (
          <Link key={path} to={"/admin/" + path}>
            <Icon size={16} />
            {label}
          </Link>
        ))}
      </div>
      <div className="stats">
        {stats.slice(0, count).map(([label, value, path]) => (
          <Link key={label} to={"/admin/" + path}>
            <section className="card">
              <ArrowUpRight size={17} className="float-right text-blue-400" />
              {label}
              <strong>{value}</strong>
            </section>
          </Link>
        ))}
      </div>
      <div className="dashgrid">
        <section className="card">
          <h2>Revenue trend</h2>
          <small>Collected · last six months · PKR</small>
          <ResponsiveContainer width="100%" height={230}>
            <AreaChart data={trend} margin={{ top: 20, left: 0, right: 10 }}>
              <defs>
                <linearGradient id="revenue" x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor="#2563eb" stopOpacity=".62" />
                  <stop offset="1" stopColor="#2563eb" stopOpacity=".03" />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#30303a" />
              <XAxis
                dataKey="month"
                fontSize={11}
                tickFormatter={(m) => String(m).slice(2)}
              />
              <YAxis
                width={48}
                fontSize={11}
                tickFormatter={(v) =>
                  Intl.NumberFormat("en", { notation: "compact" }).format(
                    v / 100,
                  )
                }
              />
              <Tooltip contentStyle={tip} formatter={money} />
              <Area
                type="monotone"
                dataKey="amount"
                name="Collected"
                stroke="#60a5fa"
                strokeWidth={3}
                fill="url(#revenue)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </section>
        <section className="card">
          <h2>Membership distribution</h2>
          <div className="distribution">
            <div>
              {people.length ? (
                <ResponsiveContainer width="100%" height={208}>
                  <PieChart>
                    <Pie
                      data={distribution.map((r, i) => ({
                        ...r,
                        fill: colors[i],
                      }))}
                      innerRadius="63%"
                      outerRadius="88%"
                      stroke="#18181f"
                      dataKey="amount"
                      isAnimationActive={false}
                    />
                    <Tooltip
                      contentStyle={tip}
                      itemStyle={{ color: "white" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                "No members"
              )}
            </div>
            <div>
              {distribution.map((v, i) => (
                <p key={v.name}>
                  <span style={{ color: colors[i] }}>●</span> {v.name} ·{" "}
                  {v.amount}
                </p>
              ))}
            </div>
          </div>
        </section>
        <section className="card">
          <h2>Revenue categories</h2>
          <small>All valid collections · PKR</small>
          <ResponsiveContainer width="100%" height={164}>
            <BarChart
              data={categories.map((v, i) => ({ ...v, fill: colors[i] }))}
              layout="vertical"
            >
              <YAxis dataKey="name" type="category" width={94} fontSize={12} />
              <XAxis type="number" hide />
              <Tooltip contentStyle={tip} formatter={money} cursor={false} />
              <Bar
                dataKey="amount"
                radius={6}
                barSize={20}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
          {categories.map((x) => (
            <p className="dashrow" key={x.name}>
              {x.name}
              <strong>{pkr(x.amount)}</strong>
            </p>
          ))}
        </section>
        <section className="card">
          <h2>Club overview</h2>
          {stats.slice(count).map(([label, value, path]) => (
            <Link className="dashrow" to={"/admin/" + path} key={label}>
              {label}
              <strong>{value}</strong>
            </Link>
          ))}
        </section>
        <Panel title="Recent registrations">
          {people
            .sort((a, b) => b.m.createdAt.localeCompare(a.m.createdAt))
            .slice(0, 5)
            .map(({ m }) => (
              <Link
                className="dashrow"
                key={m.id}
                to={"/admin/members/" + m.id}
              >
                {m.fullName}
                <small>{m.memberCode}</small>
              </Link>
            ))}
        </Panel>
        <Panel title="Recent payments">
          {payments.slice(0, 5).map((p) => (
            <Link
              className="dashrow"
              key={p.id}
              to={"/admin/payments/" + p.id + "/receipt"}
            >
              {p.receiptSnapshot.memberName} · {p.paymentDate}
              <strong>{pkr(p.amount)}</strong>
            </Link>
          ))}
        </Panel>
        <Panel title="Upcoming expirations">
          {expirations.slice(0, 5).map((v) => (
            <div className="dashrow" key={v.m.id}>
              <Link to={"/admin/members/" + v.m.id}>
                {v.m.fullName} · {v.expiry}
              </Link>
              <WhatsApp member={v.m} initial="Expiry" />
            </div>
          ))}
        </Panel>
        <Panel title="Highest balances">
          {balances.slice(0, 5).map((v) => (
            <Link
              className="dashrow"
              key={v.m.id}
              to={"/admin/members/" + v.m.id}
            >
              {v.m.fullName}
              <strong>{pkr(v.balance)}</strong>
            </Link>
          ))}
        </Panel>
        <Panel title="Pending applications">
          {requests.slice(0, 5).map((r) => (
            <Link
              className="dashrow"
              key={r.id}
              to={"/admin/requests?request=" + r.id}
            >
              {r.fullName}
              <small>{r.requestCode}</small>
            </Link>
          ))}
        </Panel>
        <Panel title="Trainer assignments">
          {trainers.map((t) => (
            <Link className="dashrow" key={t.id} to={"/admin/trainers/" + t.id}>
              {t.fullName}
              <strong>
                {t.count} / {t.maximumMembers ?? "∞"} assigned
              </strong>
            </Link>
          ))}
        </Panel>
      </div>
    </div>
  );
}

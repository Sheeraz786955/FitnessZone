import { download } from "../../services/analytics";
import { WhatsApp } from "../../features/WhatsApp";
import { Assignment } from "../../features/Assignment";
import { useState } from "react";
import { Link, useParams, useLocation } from "react-router-dom";
import { Plus, Pencil, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../../stores/app";
import { archive, normalize } from "../../services/enrollment";
import { memberView } from "../../utils/memberView";
import { Registration, message } from "../../features/Enrollment";
import { pkr } from "../../utils/fees";
import type { Member } from "../../types";
const root = "/admin/members";
function Avatar({ m }: { m: Member }) {
  return m.profilePhoto ? (
    <img className="face" alt={m.fullName} src={m.profilePhoto} />
  ) : (
    <span className="face">
      {m.fullName
        .split(/\s+/)
        .slice(0, 2)
        .map((x) => x[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
export default function Members() {
  const { id } = useParams(),
    { pathname } = useLocation();
  const m = useApp((s) => s.data!.members.find((x) => x.id === id));
  return (
    <div className="members" key={pathname}>
      {!id ? (
        pathname.endsWith("/new") ? (
          <Registration />
        ) : (
          <Directory />
        )
      ) : !m ? (
        <Link to={root}>Member not found · Back to directory</Link>
      ) : pathname.endsWith("/edit") ? (
        <Registration member={m} />
      ) : (
        <Profile m={m} />
      )}
    </div>
  );
}
function Directory() {
  const d = useApp((s) => s.data!);
  const [filters, set] = useState<Record<string, string>>({
      archive: "Current records",
      sort: "Newest",
      size: "10",
    }),
    [page, go] = useState(0);
  function change(key: string, value: string) {
    set({ ...filters, [key]: value });
    go(0);
  }
  const all = d.members.map((m) => memberView(d, m)),
    text = (filters.search ?? "").trim().toLowerCase();
  const rows = all.filter(
    ({ m, status, plan, payment, trainer }) =>
      (!filters.archive || m.archived === (filters.archive === "Archived")) &&
      (!filters.status || status === filters.status) &&
      (!filters.plan || plan === filters.plan) &&
      (!filters.payment || payment === filters.payment) &&
      (!filters.trainer || trainer === filters.trainer) &&
      ([m.fullName, m.phone, m.email, m.memberCode]
        .join(" ")
        .toLowerCase()
        .includes(text) ||
        (!!normalize(text) && normalize(m.phone).includes(normalize(text)))),
  );
  rows.sort((a, b) =>
    filters.sort === "Name"
      ? a.m.fullName.localeCompare(b.m.fullName)
      : filters.sort === "Highest balance"
        ? b.balance - a.balance
        : filters.sort === "Expiry"
          ? a.expiry.localeCompare(b.expiry)
          : filters.sort === "Member ID"
            ? a.m.memberCode.localeCompare(b.m.memberCode)
            : b.m.createdAt.localeCompare(a.m.createdAt) ||
              b.m.memberCode.localeCompare(a.m.memberCode),
  );
  const size = Number(filters.size),
    pages = Math.ceil(rows.length / size);
  function select(key: string, label: string, values: string[], any = true) {
    return (
      <label>
        {label}
        <select
          aria-label={label}
          value={filters[key] ?? ""}
          onChange={(e) => change(key, e.target.value)}
        >
          {any && <option value="">All</option>}
          {[...new Set(values)].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <div className="stack">
      <div className="line">
        <div>
          <div className="eyebrow">Directory</div>
          <h1>Members</h1>
        </div>
        <button
          className="outlineBtn"
          disabled={!rows.length}
          onClick={() =>
            download(
              rows.map(
                ({ m, plan, status, payment, balance, trainer, expiry }) => ({
                  ID: m.memberCode,
                  Member: m.fullName,
                  Phone: m.phone,
                  Email: m.email ?? "",
                  Plan: plan,
                  Status: status,
                  Payment: payment,
                  Balance: balance,
                  Trainer: trainer,
                  Expiry: expiry,
                }),
              ),
              "Members",
            )
          }
        >
          Export CSV
        </button>
        <Link className="btn" to={root + "/new"}>
          <Plus size={18} />
          Add member
        </Link>
      </div>
      <div className="card stack">
        <input
          type="search"
          aria-label="Search members"
          placeholder="Search by name, ID, phone or email"
          value={filters.search ?? ""}
          onChange={(e) => change("search", e.target.value)}
        />
        <div className="filters">
          {select("archive", "Records", ["Current records", "Archived"])}
          {select(
            "plan",
            "Plan",
            d.plans.map((p) => p.name),
          )}
          {select(
            "status",
            "Membership",
            all.map((x) => x.status),
          )}
          {select(
            "payment",
            "Payment",
            all.map((x) => x.payment),
          )}
          {select(
            "trainer",
            "Trainer",
            all.map((x) => x.trainer),
          )}
          {select(
            "sort",
            "Sort by",
            ["Newest", "Name", "Member ID", "Highest balance", "Expiry"],
            false,
          )}
        </div>
        <div className="line">
          <strong>{rows.length} members</strong>
          <button
            className="link"
            onClick={() => {
              set({ archive: "Current records", sort: "Newest", size: "10" });
              go(0);
            }}
          >
            Reset filters
          </button>
        </div>
        {rows.length ? (
          <>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "Member",
                      "Phone",
                      "Plan",
                      "Membership",
                      "Payment",
                      "Balance",
                      "Trainer",
                      "Expiry",
                      "Actions",
                    ].map((x) => (
                      <th key={x}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows
                    .slice(page * size, (page + 1) * size)
                    .map(
                      ({
                        m,
                        plan,
                        status,
                        payment,
                        balance,
                        trainer,
                        expiry,
                      }) => (
                        <tr key={m.id}>
                          <td>
                            <Link className="identity" to={root + "/" + m.id}>
                              <Avatar m={m} />
                              <div>
                                {m.fullName}
                                <small>
                                  {m.memberCode}
                                  {m.archived ? " · Archived" : ""}
                                </small>
                              </div>
                            </Link>
                          </td>
                          <td>{m.phone}</td>
                          <td>{plan}</td>
                          <td>
                            <span className="badge" data-status={status}>
                              {status}
                            </span>
                          </td>
                          <td>{payment}</td>
                          <td>{pkr(balance)}</td>
                          <td>{trainer}</td>
                          <td>{expiry}</td>
                          <td>
                            <Link to={root + "/" + m.id}>View</Link> ·{" "}
                            <Link to={root + "/" + m.id + "/edit"}>Edit</Link> ·{" "}
                            <WhatsApp member={m} />
                          </td>
                        </tr>
                      ),
                    )}
                </tbody>
              </table>
            </div>
            <div className="line">
              {select("size", "Rows per page", ["10", "25", "50"], false)}
              <div className="identity">
                <button
                  aria-label="Previous page"
                  className="outlineBtn"
                  disabled={!page}
                  onClick={() => go(page - 1)}
                >
                  <ChevronLeft />
                </button>
                {page + 1} / {pages}
                <button
                  aria-label="Next page"
                  className="outlineBtn"
                  disabled={page + 1 >= pages}
                  onClick={() => go(page + 1)}
                >
                  <ChevronRight />
                </button>
              </div>
            </div>
          </>
        ) : (
          <p>No matching members. Reset the filters or add a member.</p>
        )}
      </div>
    </div>
  );
}
function Profile({ m }: { m: Member }) {
  const d = useApp((s) => s.data!),
    v = memberView(d, m),
    [tab, set] = useState("Overview");
  const payments = d.payments.filter((p) => p.memberId === m.id).reverse(),
    assignments = d.trainerAssignments
      .filter((a) => a.memberId === m.id)
      .reverse();
  return (
    <div className="stack">
      <Link to={root}>← Member directory</Link>
      <div className="card stack">
        <div className="line">
          <div className="identity">
            <Avatar m={m} />
            <div>
              <small>
                {m.memberCode} {m.archived ? "· Archived" : ""}
              </small>
              <h1>{m.fullName}</h1>
            </div>
          </div>
          <WhatsApp member={m} />
          <Link to={root + "/" + m.id + "/card"}>Print ID card</Link>
          <Link className="btn" to={root + "/" + m.id + "/edit"}>
            <Pencil size={16} />
            Edit member
          </Link>
        </div>
        <div className="filters">
          {Object.entries({
            Plan: v.plan,
            Membership: v.status,
            Payment: v.payment,
            Balance: pkr(v.balance),
            Trainer: v.trainer,
            Expiry: v.expiry,
          }).map(([k, x]) => (
            <div key={k}>
              <small>{k}</small>
              <span>{x}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="tabs">
        {["Overview", "Subscriptions", "Payments", "Trainer"].map((x) => (
          <button key={x} aria-pressed={tab === x} onClick={() => set(x)}>
            {x}
          </button>
        ))}
      </div>
      <section className="card stack">
        <h2>{tab}</h2>
        {tab === "Overview" && (
          <>
            <div className="fields">
              {Object.entries({
                Phone: m.phone,
                Email: m.email,
                Gender: m.gender,
                "Date of birth": m.dateOfBirth,
                Address: m.address,
                Joined: m.joiningDate,
                "Emergency contact": m.emergencyContact,
                "Emergency phone": m.emergencyPhone,
                Notes: m.notes,
              }).map(([k, x]) => (
                <div key={k}>
                  <small>{k}</small>
                  {x || "—"}
                </div>
              ))}
            </div>
            <button
              className="outlineBtn justify-self-start"
              onClick={() => {
                if (
                  !window.confirm(
                    (m.archived ? "Restore " : "Archive ") +
                      m.fullName +
                      "? History will be retained.",
                  )
                )
                  return;
                try {
                  useApp
                    .getState()
                    .commit((x) => archive(x, m.id, !m.archived));
                  toast.success(
                    m.archived ? "Member restored" : "Member archived",
                  );
                } catch (e) {
                  toast.error(message(e));
                }
              }}
            >
              {m.archived ? "Restore" : "Archive"} member
            </button>
          </>
        )}
        {tab === "Subscriptions" &&
          (v.terms.length
            ? v.terms.map(({ s, status, invoice }) => (
                <article className="line" key={s.id}>
                  <div>
                    {s.subscriptionCode} · {s.planNameSnapshot}
                    <small>
                      {status} · Requested {s.requestedStartDate} · Expiry{" "}
                      {s.expiryDate ?? "—"}
                    </small>
                  </div>
                  <div>
                    <Link to={"/admin/subscriptions?id=" + s.id}>
                      {invoice.invoiceNumber} · {pkr(invoice.totalPayable)} →
                    </Link>
                    {invoice.items.map((x) => (
                      <small key={x.id}>
                        {x.description} · {pkr(x.netAmount)}
                      </small>
                    ))}
                  </div>
                </article>
              ))
            : "No subscriptions yet.")}
        {tab === "Payments" &&
          (payments.length
            ? payments.map((p) => (
                <div key={p.id} className="line">
                  <div>
                    <Link to={"/admin/payments/" + p.id + "/receipt"}>
                      {p.receiptNumber} · {p.paymentDate}
                    </Link>
                    <small>
                      {p.paymentCode} · {p.method}
                    </small>
                  </div>
                  {p.voidedAt ? "Void · " : ""}
                  {pkr(p.amount)}
                </div>
              ))
            : "No payments recorded.")}
        {tab === "Trainer" &&
          v.terms.map(({ s }) => <Assignment key={s.id} s={s} />)}
        {tab === "Trainer" &&
          (assignments.length
            ? assignments.map((a) => (
                <div key={a.id}>
                  {d.trainers.find((t) => t.id === a.trainerId)?.fullName}
                  <small>
                    {a.assignedAt.slice(0, 10)} –{" "}
                    {a.endedAt?.slice(0, 10) ?? "Current"} {a.endReason}
                  </small>
                </div>
              ))
            : "No trainer assigned.")}
      </section>
    </div>
  );
}

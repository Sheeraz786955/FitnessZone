import { format, parseISO, startOfWeek, subMonths } from "date-fns";
import type { FitZoneAppData as Data, Payment } from "../types";
import { today } from "../utils/date";
import { memberView } from "../utils/memberView";
import { term, shift } from "./ledger";
import { salaryState } from "./salaries";
import { loadCount } from "./trainers";
import { pkr } from "../utils/fees";
export const dateKey = (stamp: string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Karachi" }).format(
    new Date(stamp),
  );
export const active = (status: string) =>
  ["Active", "Expiring soon"].includes(status);
export function split(d: Data, p: Payment) {
  const amounts = { membership: 0, admission: 0, personal_training: 0 };
  const inv = d.invoices.find((i) => i.id === p.invoiceId)!;
  if (!p.voidedAt)
    for (const a of p.allocations)
      amounts[inv.items.find((i) => i.id === a.invoiceItemId)!.type] +=
        a.amount;
  return amounts;
}
export function analytics(d: Data) {
  const people = d.members
    .filter((m) => !m.archived)
    .map((m) => memberView(d, m));
  const payments = d.payments
    .filter((p) => !p.voidedAt)
    .reverse()
    .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  const requests = d.subscriptionRequests
    .filter((r) => r.status === "pending")
    .reverse();
  const month = today().slice(0, 7);
  const trend = Array.from({ length: 6 }, (_, i) => ({
    month: format(subMonths(parseISO(today()), 5 - i), "yyyy-MM"),
    amount: 0,
  }));
  let revenue = 0,
    admission = 0,
    training = 0;
  for (const p of payments) {
    const parts = split(d, p);
    revenue += p.amount;
    admission += parts.admission;
    training += parts.personal_training;
    const point = trend.find((x) => p.paymentDate.startsWith(x.month));
    if (point) point.amount += p.amount;
  }
  const categories = [
    { name: "Membership", amount: revenue - admission - training },
    { name: "Admission", amount: admission },
    { name: "Training", amount: training },
  ];
  const distribution = Array.from(
    new Set(people.map((v) => v.status)),
    (name) => ({
      name,
      amount: people.filter((v) => v.status === name).length,
    }),
  );
  const balances = d.members
    .map((m) => memberView(d, m))
    .filter((v) => v.balance)
    .sort((a, b) => b.balance - a.balance);
  const trainers = d.trainers
    .filter((t) => t.status !== "archived")
    .map((t) => ({ ...t, count: loadCount(d, t.id) }));
  const expirations = people
    .filter((v) => active(v.status))
    .sort((a, b) => a.expiry.localeCompare(b.expiry));
  const pending = d.trainerSalaries.reduce(
    (sum, s) => sum + salaryState(d, s).balance,
    0,
  );
  const stats = [
    ["Total members", people.length, "members"],
    ["Active members", expirations.length, "members"],
    ["Monthly revenue", pkr(trend[5].amount), "reports"],
    [
      "Pending dues",
      pkr(balances.reduce((sum, v) => sum + v.balance, 0)),
      "dues",
    ],
    [
      "Awaiting payment",
      people.filter((v) => v.status === "Awaiting payment").length,
      "dues",
    ],
    [
      "Expiring soon",
      people.filter((v) => v.status === "Expiring soon").length,
      "renewals",
    ],
    [
      "Expired members",
      people.filter(
        (v) => !active(v.status) && v.terms.some((t) => t.status === "Expired"),
      ).length,
      "renewals",
    ],
    [
      "New this month",
      people.filter((v) => dateKey(v.m.createdAt).startsWith(month)).length,
      "members",
    ],
    ["Total revenue", pkr(revenue), "reports"],
    ["Admission collections", pkr(admission), "reports"],
    ["Training collections", pkr(training), "reports"],
    ["Total trainers", trainers.length, "trainers"],
    ["Pending salaries", pkr(pending), "salaries"],
    ["Pending applications", requests.length, "requests"],
  ] as const;
  return {
    people,
    payments,
    requests,
    trend,
    categories,
    distribution,
    balances,
    trainers,
    expirations,
    stats,
  };
}
export const reports = [
  "Revenue",
  "Membership",
  "Admission fees",
  "Personal training",
  "Outstanding dues",
  "Payment method",
  "Member growth",
  "Plan performance",
  "Trainer assignments",
  "Salary",
  "Renewals",
  "Cancellations",
  "Discounts",
] as const;
export type Report = (typeof reports)[number];
export type Row = Record<string, string | number>;
export const periods = [
  "All time",
  "Today",
  "This week",
  "This month",
  "Last month",
  "Last three months",
  "This year",
  "Custom",
];
export function range(period: string, from = "", to = "", day = today()) {
  const month = day.slice(0, 7) + "-01";
  const back = (n: number) =>
    format(subMonths(parseISO(month), n), "yyyy-MM-dd");
  switch (period) {
    case "Today":
      return [day, day];
    case "This week":
      return [
        format(startOfWeek(parseISO(day), { weekStartsOn: 1 }), "yyyy-MM-dd"),
        day,
      ];
    case "This month":
      return [month, day];
    case "Last month":
      return [back(1), shift(month, -1)];
    case "Last three months":
      return [back(2), day];
    case "This year":
      return [day.slice(0, 4) + "-01-01", day];
    case "Custom":
      return [from, to];
    default:
      return ["", ""];
  }
}
export function reportRows(d: Data, name: Report): Row[] {
  const rows: Row[] = [];
  const trainer = (id?: string) => {
    const t = d.trainers.find((t) => t.id === id);
    return t ? t.fullName + " · " + t.trainerCode : "Unassigned";
  };
  const member = (id: string) => {
    const m = d.members.find((m) => m.id === id)!;
    return { Member: m.fullName, ID: m.memberCode };
  };
  if (name === "Salary") {
    for (const s of d.trainerSalaries) {
      const { paid, balance, status } = salaryState(d, s);
      rows.push({
        Date: s.salaryMonth + "-01",
        Trainer: trainer(s.trainerId),
        Status: status,
        Base: s.baseSalary,
        Bonus: s.bonus,
        Deduction: s.deduction,
        Net: s.netSalary,
        Paid: paid,
        Balance: balance,
      });
    }
  } else if (name === "Trainer assignments") {
    for (const t of d.trainers) {
      const history = d.trainerAssignments.filter((a) => a.trainerId === t.id);
      const base = {
        Trainer: trainer(t.id),
        Capacity: t.maximumMembers ?? "Unlimited",
        Current: loadCount(d, t.id),
      };
      if (!history.length)
        rows.push({
          Date: t.joiningDate,
          ...base,
          Member: "—",
          ID: "—",
          Plan: "—",
          Status: "Unassigned",
          Ended: "—",
        });
      for (const a of history)
        rows.push({
          Date: dateKey(a.assignedAt),
          ...base,
          ...member(a.memberId),
          Plan: d.subscriptions.find((s) => s.id === a.subscriptionId)!
            .planNameSnapshot,
          Status: a.endedAt
            ? "Ended"
            : t.status === "active"
              ? "Assigned"
              : "Needs replacement",
          Ended: a.endedAt ? dateKey(a.endedAt) : "—",
        });
    }
  } else if (name === "Membership" || name === "Member growth") {
    for (const m of d.members) {
      const v = memberView(d, m);
      rows.push({
        Date: dateKey(m.createdAt),
        ...member(m.id),
        Phone: m.phone,
        Email: m.email ?? "",
        Joined: m.joiningDate,
        Plan: v.plan,
        Trainer: v.trainer,
        Status: v.status,
        Archived: m.archived ? "Yes" : "No",
        Expiry: v.expiry,
        Balance: v.balance,
      });
    }
  } else if (
    [
      "Revenue",
      "Payment method",
      "Admission fees",
      "Personal training",
      "Plan performance",
    ].includes(name)
  ) {
    for (const p of d.payments) {
      if (p.voidedAt) continue;
      const s = d.subscriptions.find((x) => x.invoiceId === p.invoiceId)!,
        r = p.receiptSnapshot;
      const a = split(d, p),
        amount =
          name === "Admission fees"
            ? a.admission
            : name === "Personal training"
              ? a.personal_training
              : p.amount;
      if (!amount) continue;
      const assigned = d.trainerAssignments.find(
        (x) =>
          x.subscriptionId === s.id &&
          x.assignedAt <= p.createdAt &&
          (!x.endedAt || x.endedAt > p.createdAt),
      );
      rows.push({
        Date: p.paymentDate,
        Receipt: p.receiptNumber,
        Invoice: r.invoiceNumber,
        Payment: p.paymentCode,
        Member: r.memberName,
        ID: r.memberCode,
        Plan: r.planName,
        Trainer: trainer(assigned?.trainerId),
        Status: term(d, s).status,
        Method: p.method.replace("_", " "),
        Membership: a.membership,
        Admission: a.admission,
        Training: a.personal_training,
        Collected: amount,
      });
    }
  } else
    for (const s of d.subscriptions) {
      const { invoice, due, status, trainer: t } = term(d, s);
      if (
        (name === "Outstanding dues" && !due) ||
        (name === "Renewals" && !s.renewedFromId) ||
        (name === "Cancellations" && !s.cancelledAt) ||
        (name === "Discounts" && !s.discountAmount)
      )
        continue;
      rows.push({
        Date: dateKey(
          name === "Cancellations" ? s.cancelledAt! : invoice.issuedAt,
        ),
        ...member(s.memberId),
        Subscription: s.subscriptionCode,
        Invoice: invoice.invoiceNumber,
        Plan: s.planNameSnapshot,
        Trainer: trainer(t?.id),
        Status: status,
        Start: s.actualStartDate ?? s.requestedStartDate,
        Expiry: s.expiryDate ?? "—",
        Discount: s.discountAmount,
        Invoiced: invoice.totalPayable,
        Balance: due,
        ...(name === "Cancellations" && { Reason: s.cancellationReason ?? "" }),
        ...(name === "Renewals" && {
          Previous:
            d.subscriptions.find((x) => x.id === s.renewedFromId)
              ?.subscriptionCode ?? "",
        }),
      });
    }
  return rows;
}
export function filterRows(
  rows: Row[],
  filters: Record<string, string>,
  start: string,
  end: string,
  search: string,
) {
  return rows.filter(
    (row) =>
      (!start || row.Date >= start) &&
      (!end || row.Date <= end) &&
      Object.entries(filters).every(([key, v]) => !v || row[key] === v) &&
      Object.values(row)
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
}
export function groupRows(rows: Row[], name: Report): Row[] {
  const key =
    name === "Plan performance"
      ? "Plan"
      : name === "Payment method"
        ? "Method"
        : name === "Member growth"
          ? "Month"
          : "";
  if (!key) return rows;
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    const k = key === "Month" ? String(r.Date).slice(0, 7) : String(r[key]);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }
  return [...groups].map(([k, list]): Row =>
    key === "Month"
      ? { Month: k, Registrations: list.length }
      : {
          [key]: k,
          Members: new Set(list.map((r) => r.ID)).size,
          Transactions: list.length,
          Invoices: new Set(list.map((r) => r.Invoice)).size,
          Collected: list.reduce((n, r) => n + Number(r.Collected), 0),
        },
  );
}
export const display = (k: string, v: string | number) =>
  typeof v === "number" &&
  ![
    "Current",
    "Capacity",
    "Members",
    "Transactions",
    "Invoices",
    "Registrations",
  ].includes(k)
    ? pkr(v)
    : String(v);
export function csv(rows: Row[]) {
  function cell(value: string) {
    const safe = /^[\s\u0000-\u001f\uFEFF]*[=+@\-]|^[\t\r\n]/.test(value)
      ? "'" + value
      : value;
    return '"' + safe.replaceAll('"', '""') + '"';
  }
  const keys = Object.keys(rows[0] ?? {});
  return (
    "\uFEFF" +
    [keys, ...rows.map((r) => keys.map((k) => display(k, r[k])))]
      .map((row) => row.map(cell).join(","))
      .join("\r\n")
  );
}
export function download(rows: Row[], filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([csv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  a.download = filename + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

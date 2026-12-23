import type {
  FitZoneAppData as Data,
  Notification,
  Member,
  Subscription,
} from "../types";
import { term, shift } from "./ledger";
import { dateKey, active } from "./analytics";
import { today } from "../utils/date";
import { record } from "../data/demo";
import { pkr } from "../utils/fees";
import { memberView } from "../utils/memberView";
import { salaryState } from "./salaries";
export function reminders(d: Data) {
  const now = new Date().toISOString(),
    seen = new Set<string>();
  let changed = false;
  function add(
    type: Notification["type"],
    id: string,
    title: string,
    message: string,
    path: string,
  ) {
    const key = type === "new_request" ? "request-" + id : type + "-" + id;
    seen.add(key);
    const targetRoute = "/admin/" + path;
    const old = d.notifications.find((n) => n.deduplicationKey === key);
    if (!old) {
      d.notifications.push({
        ...record(now),
        deduplicationKey: key,
        type,
        title,
        message,
        relatedRecordId: id,
        targetRoute,
        read: false,
      });
      changed = true;
    } else if (
      !old.dismissed &&
      (old.resolvedAt ||
        old.message !== message ||
        old.title !== title ||
        old.targetRoute !== targetRoute)
    ) {
      Object.assign(old, {
        title,
        message,
        targetRoute,
        updatedAt: now,
        read: false,
        resolvedAt: undefined,
      });
      changed = true;
    }
  }
  for (const r of d.subscriptionRequests)
    if (r.status === "pending")
      add(
        "new_request",
        r.id,
        "New membership request",
        r.fullName + " · " + r.requestCode,
        "requests?request=" + r.id,
      );
  for (const m of d.members) {
    const { terms, status } = memberView(d, m);
    for (const { s, due, status: state, trainer } of terms) {
      const prefix = m.fullName + " · " + s.subscriptionCode + " · ",
        path = "subscriptions?id=" + s.id;
      if (due)
        add(
          s.renewedFromId && !s.cancelledAt
            ? "renewal_pending"
            : "payment_pending",
          s.id,
          s.renewedFromId && !s.cancelledAt
            ? "Renewal payment due"
            : "Payment due",
          prefix + pkr(due),
          "dues?id=" + s.id,
        );
      if (m.archived || s.cancelledAt) continue;
      if (active(state))
        add(
          "membership_activated",
          s.id,
          "Membership activated",
          prefix + s.actualStartDate,
          path,
        );
      if (state === "Expiring soon")
        add(
          "membership_expiring",
          s.id,
          "Membership expiring",
          prefix + s.expiryDate,
          "renewals?id=" + s.id,
        );
      if (
        state === "Expired" &&
        !active(status) &&
        terms.find((x) => x.status === "Expired")?.s.id === s.id
      )
        add(
          "membership_expired",
          s.id,
          "Membership expired",
          prefix + s.expiryDate,
          "renewals?id=" + s.id,
        );
      if (
        state !== "Expired" &&
        s.personalTrainingEnabled &&
        trainer?.status !== "active"
      )
        add(
          "trainer_assignment",
          s.id,
          "Trainer needed",
          prefix + "Review assignment",
          "trainers?assign=" + s.id,
        );
    }
  }
  for (const s of d.trainerSalaries) {
    const { balance } = salaryState(d, s);
    if (balance)
      add(
        "salary_pending",
        s.id,
        "Salary outstanding",
        d.trainers.find((t) => t.id === s.trainerId)!.fullName +
          " · " +
          s.salaryMonth +
          " · " +
          pkr(balance),
        "salaries?month=" + s.salaryMonth + "&trainer=" + s.trainerId,
      );
  }
  const g = d.settings;
  if (
    shift(dateKey(g.lastBackupAt ?? d.createdAt), g.backupReminderDays) <=
    today()
  )
    add(
      "backup_reminder",
      g.id,
      "Backup due",
      "Review local data and backup status.",
      "backup",
    );
  for (const n of d.notifications)
    if (!seen.has(n.deduplicationKey) && (!n.resolvedAt || n.dismissed)) {
      n.resolvedAt ??= now;
      n.updatedAt = now;
      n.dismissed = undefined;
      n.read = true;
      changed = true;
    }
  return changed;
}
export function international(phone: string) {
  const value = phone.trim();
  if (!/^\+?[\d ()-]+$/.test(value)) return "";
  const digits = value
    .replace(/\D/g, "")
    .replace(/^00/, "")
    .replace(/^03/, "923");
  return /^[1-9]\d{9,14}$/.test(digits) ? digits : "";
}
export function waLink(phone: string, text: string) {
  const number = international(phone);
  return number && text.trim()
    ? "https://wa.me/" + number + "?text=" + encodeURIComponent(text.trim())
    : "";
}
export function templates(d: Data, m: Member, s?: Subscription) {
  const v = memberView(d, m),
    plan = s?.planNameSnapshot ?? (v.plan === "—" ? "membership" : v.plan),
    expiry = s ? (s.expiryDate ?? "") : v.expiry === "—" ? "" : v.expiry,
    due = s ? term(d, s).due : v.balance;
  const prefix =
    "Hello " +
    m.fullName +
    ", this is " +
    d.settings.gymName +
    " (" +
    d.settings.phone +
    "). ";
  return {
    Approval:
      prefix +
      "Your " +
      plan +
      " application has been approved. Please contact reception to complete your membership.",
    "Payment due":
      prefix +
      "Your outstanding balance is " +
      pkr(due) +
      ". Please arrange payment at reception.",
    "Full payment":
      prefix +
      "We have received full payment for your " +
      plan +
      " membership. Thank you.",
    Activation:
      prefix +
      "Your " +
      plan +
      " membership is active." +
      (expiry ? " Your last day is " + expiry + "." : ""),
    Expiry:
      prefix +
      "Your membership expires" +
      (expiry ? " on " + expiry : " soon") +
      ". Contact us to renew.",
    Expired:
      prefix +
      "Your membership expired" +
      (expiry ? " on " + expiry : "") +
      ". Please contact us to renew.",
  };
}

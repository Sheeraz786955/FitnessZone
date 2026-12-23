import { addDays, addMonths, formatISO, parseISO } from "date-fns";
import type {
  FitZoneAppData as Data,
  Invoice,
  Payment,
  Subscription,
} from "../types";
import { record, nextCode } from "../data/demo";
import { admissionState } from "../utils/fees";
import { today } from "../utils/date";
import { z } from "zod";
const iso = (date: Date) => formatISO(date, { representation: "date" });
export const shift = (day: string, n: number) => iso(addDays(parseISO(day), n));
export const expiry = (day: string, months: number) =>
  iso(addDays(addMonths(parseISO(day), months), -1));
const calendar = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Karachi" });
const dateOf = (stamp: string) => calendar.format(new Date(stamp));
const order = { admission: 0, membership: 1, personal_training: 2 };
function allocated(d: Data, id: string) {
  return d.payments.reduce(
    (sum, p) =>
      p.voidedAt
        ? sum
        : sum +
          p.allocations.reduce(
            (n, a) => n + (a.invoiceItemId === id ? a.amount : 0),
            0,
          ),
    0,
  );
}
// Only the unbilled remainder of one member obligation can be collected on cancelled invoices.
function carried(d: Data, inv: Invoice) {
  let left = admissionState(d, inv.memberId).chargeable;
  for (const other of d.invoices.slice().reverse()) {
    if (other.id === inv.id) break;
    if (!other.cancelledAt || other.memberId !== inv.memberId) continue;
    const line = other.items.find((i) => i.type === "admission");
    if (line)
      left = Math.max(
        0,
        left - (line.netAmount - line.closedAmount - allocated(d, line.id)),
      );
  }
  return left;
}
export function ledger(d: Data, inv: Invoice) {
  const lines = inv.items
    .map((item) => {
      const paid = allocated(d, item.id),
        open = item.netAmount - item.closedAmount - paid;
      const due = !inv.cancelledAt
        ? open
        : item.type === "admission"
          ? Math.min(open, carried(d, inv))
          : 0;
      return { item, paid, due };
    })
    .sort((a, b) => order[a.item.type] - order[b.item.type]);
  const paid = lines.reduce((n, x) => n + x.paid, 0),
    due = lines.reduce((n, x) => n + x.due, 0);
  return {
    lines,
    paid,
    due,
    closed: inv.totalPayable - paid - due,
    payment: due ? (paid ? "Partially paid" : "Unpaid") : "Fully paid",
  };
}
export function term(d: Data, s: Subscription, day = today()) {
  const invoice = d.invoices.find((i) => i.id === s.invoiceId)!;
  const info = ledger(d, invoice);
  const assignment = d.trainerAssignments.find(
    (a) => a.subscriptionId === s.id && !a.endedAt,
  );
  const trainer = d.trainers.find((t) => t.id === assignment?.trainerId);
  const ready =
    trainer?.status === "active" &&
    (!trainer.maximumMembers ||
      d.trainerAssignments.filter(
        (a) => a.trainerId === trainer.id && !a.endedAt,
      ).length <= trainer.maximumMembers);
  const status = s.cancelledAt
    ? "Cancelled"
    : s.expiryDate && s.expiryDate < day
      ? "Expired"
      : info.due
        ? "Awaiting payment"
        : !s.activatedAt && s.personalTrainingEnabled && !ready
          ? "Awaiting trainer"
          : !s.actualStartDate || !s.activatedAt || s.actualStartDate > day
            ? "Upcoming"
            : s.expiryDate! <= shift(day, d.settings.expiryReminderDays)
              ? "Expiring soon"
              : "Active";
  return { s, invoice, ...info, assignment, trainer, status };
}
export function evaluate(d: Data, day = today()) {
  let changed = false;
  const now = new Date().toISOString();
  for (const a of d.trainerAssignments) {
    if (a.endedAt) continue;
    const s = d.subscriptions.find((x) => x.id === a.subscriptionId)!;
    if (s.cancelledAt || (s.expiryDate && s.expiryDate < day)) {
      a.endedAt = a.updatedAt = now;
      a.endReason = s.cancelledAt ? "Cancelled" : "Expired";
      changed = true;
    }
  }
  for (const s of d.subscriptions) {
    if (
      !s.approvedAt ||
      s.cancelledAt ||
      s.actualStartDate ||
      s.requestedStartDate > day
    )
      continue;
    const { status, assignment, invoice } = term(d, s, day);
    if (status !== "Upcoming") continue;
    const dates = [s.requestedStartDate, dateOf(s.approvedAt)];
    for (const p of d.payments)
      if (p.invoiceId === s.invoiceId && !p.voidedAt)
        dates.push(dateOf(p.createdAt), p.paymentDate);
    // An open assignment is updated when its trainer becomes available again.
    if (assignment)
      dates.push(dateOf(assignment.assignedAt), dateOf(assignment.updatedAt));
    if (invoice.items.some((i) => i.type === "admission" && i.closedAmount)) {
      const waiver = d.admissionObligations.find(
        (a) => a.memberId === s.memberId,
      )?.waivedAt;
      if (waiver) dates.push(dateOf(waiver));
    }
    const start = dates.sort().at(-1)!,
      end = expiry(start, s.durationMonths);
    if (
      start > day ||
      d.subscriptions.some(
        (x) =>
          x.memberId === s.memberId &&
          !x.cancelledAt &&
          x.actualStartDate &&
          x.actualStartDate <= end &&
          x.expiryDate! >= start,
      )
    )
      continue;
    s.actualStartDate = start;
    s.expiryDate = end;
    s.activatedAt = s.updatedAt = now;
    changed = true;
  }
  return changed;
}
export function pay(
  d: Data,
  id: string,
  amount: number,
  method: Payment["method"],
  paymentDate = today(),
  transactionReference?: string,
  notes?: string,
) {
  const inv = d.invoices.find((i) => i.id === id)!;
  const { lines, due, paid, closed } = ledger(d, inv);
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > due)
    throw Error("Enter a positive amount within the outstanding balance.");
  if (!z.iso.date().safeParse(paymentDate).success || paymentDate > today())
    throw Error("Choose a valid payment date up to today.");
  let left = amount;
  const allocations = lines
    .map((x) => {
      const amount = Math.min(left, x.due);
      left -= amount;
      return { invoiceItemId: x.item.id, amount };
    })
    .filter((a) => a.amount);
  const s = d.subscriptions.find((x) => x.id === inv.subscriptionId)!,
    m = d.members.find((x) => x.id === inv.memberId)!,
    g = d.settings;
  const p: Payment = {
    ...record(),
    paymentCode: nextCode(d, "payment"),
    receiptNumber: nextCode(d, "receipt"),
    memberId: m.id,
    invoiceId: id,
    amount,
    method,
    paymentDate,
    transactionReference,
    notes,
    allocations,
    receiptSnapshot: {
      gymName: g.gymName,
      gymAddress: g.address,
      gymEmail: g.email,
      gymLogo: g.logo,
      gymPhone: g.phone,
      memberName: m.fullName,
      memberCode: m.memberCode,
      invoiceNumber: inv.invoiceNumber,
      planName: s.planNameSnapshot,
      membershipFee: s.membershipFee,
      personalTrainingFee: s.personalTrainingFee,
      admissionFee:
        inv.items.find((x) => x.type === "admission")?.netAmount ?? 0,
      discount: inv.totalDiscount,
      totalPayable: inv.totalPayable,
      closedAmount: closed,
      previousPayments: paid,
      currentPayment: amount,
      balanceAfterPayment: due - amount,
      paymentStatus: due === amount ? "fully_paid" : "partially_paid",
      receiptFooter: g.receiptFooter,
    },
  };
  d.payments.push(p);
  evaluate(d);
  return p;
}
function closeServices(d: Data, inv: Invoice) {
  for (const i of inv.items)
    if (i.type !== "admission")
      i.closedAmount = i.netAmount - allocated(d, i.id);
  inv.updatedAt = new Date().toISOString();
}
export function voidPayment(d: Data, id: string, reason: string) {
  const p = d.payments.find((x) => x.id === id);
  if (!p || p.voidedAt || !reason.trim())
    throw Error("Select a valid payment and provide a void reason.");
  p.voidedAt = p.updatedAt = new Date().toISOString();
  p.voidReason = reason.trim();
  const inv = d.invoices.find((x) => x.id === p.invoiceId)!;
  if (inv.cancelledAt) closeServices(d, inv);
  d.activityLogs.push({
    ...record(),
    entityId: id,
    entityType: "Payment",
    action: "void",
    description: p.voidReason,
  });
}
export function cancel(
  d: Data,
  id: string,
  reason: string,
  confirmed: boolean,
) {
  const s = d.subscriptions.find((x) => x.id === id)!;
  const { invoice, status, assignment } = term(d, s);
  if (!confirmed || !reason.trim() || ["Cancelled", "Expired"].includes(status))
    throw Error("Confirm cancellation with a reason for an open term.");
  const now = new Date().toISOString();
  s.cancelledAt = s.updatedAt = invoice.cancelledAt = now;
  s.cancellationReason = reason.trim();
  closeServices(d, invoice);
  if (assignment) {
    assignment.endedAt = assignment.updatedAt = now;
    assignment.endReason = s.cancellationReason;
  }
  d.activityLogs.push({
    ...record(),
    entityId: id,
    entityType: "Subscription",
    action: "cancel",
    description: status + " · " + s.cancellationReason,
  });
}

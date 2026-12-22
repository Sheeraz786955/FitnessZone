import { addDays, formatISO, parseISO } from "date-fns";
import type { FitZoneAppData as Data, Member, Subscription } from "../types";
import { today } from "./date";
import { admissionState } from "./fees";
export function term(d: Data, s: Subscription) {
  const invoice = d.invoices.find((i) => i.id === s.invoiceId)!;
  const paid = d.payments.reduce(
    (n, p) => n + (!p.voidedAt && p.invoiceId === invoice.id ? p.amount : 0),
    0,
  );
  const due =
    invoice.totalPayable -
    paid -
    invoice.items.reduce((n, x) => n + x.closedAmount, 0);
  const assignment = d.trainerAssignments.find(
    (a) => a.subscriptionId === s.id && !a.endedAt,
  );
  const trainer = d.trainers.find((t) => t.id === assignment?.trainerId);
  const day = today();
  const status = s.cancelledAt
    ? "Cancelled"
    : s.expiryDate && s.expiryDate < day
      ? "Expired"
      : due
        ? "Awaiting payment"
        : !s.activatedAt &&
            s.personalTrainingEnabled &&
            trainer?.status !== "active"
          ? "Awaiting trainer"
          : !s.actualStartDate || s.actualStartDate > day
            ? "Upcoming"
            : s.expiryDate! <=
                formatISO(
                  addDays(parseISO(day), d.settings.expiryReminderDays),
                  { representation: "date" },
                )
              ? "Expiring soon"
              : "Active";
  return { s, invoice, trainer, status, paid, due };
}
export function memberView(d: Data, m: Member) {
  const terms = d.subscriptions
    .filter((x) => x.memberId === m.id)
    .reverse()
    .map((x) => term(d, x));
  const current =
    terms.find((t) => !t.s.cancelledAt && t.status !== "Expired") ?? terms[0];
  const outstanding = d.admissionObligations.some((a) => a.memberId === m.id)
    ? admissionState(d, m.id).chargeable
    : 0;
  const balance = terms.reduce(
    (n, t) => n + (t.s.cancelledAt ? 0 : t.due),
    outstanding,
  );
  const payment = !terms.length
    ? "—"
    : !balance
      ? "Fully paid"
      : terms.some((t) => !t.s.cancelledAt && t.due && t.paid)
        ? "Partially paid"
        : "Unpaid";
  return {
    m,
    terms,
    balance,
    payment,
    status: current?.status ?? "No membership",
    plan: current?.s.planNameSnapshot ?? "—",
    trainer: current?.trainer?.fullName ?? "Unassigned",
    expiry: current?.s.expiryDate ?? "—",
  };
}

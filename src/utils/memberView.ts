import { term } from "../services/ledger";
import type { FitZoneAppData as Data, Member } from "../types";
import { today } from "./date";
import { admissionState } from "./fees";
export function memberView(d: Data, m: Member) {
  const terms = d.subscriptions
    .filter((x) => x.memberId === m.id)
    .reverse()
    .map((x) => term(d, x));
  const current =
    terms.find(
      (t) =>
        !t.s.cancelledAt &&
        t.s.actualStartDate &&
        t.s.actualStartDate <= today() &&
        t.s.expiryDate! >= today(),
    ) ??
    terms.find((t) => !t.s.cancelledAt && t.status !== "Expired") ??
    terms[0];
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

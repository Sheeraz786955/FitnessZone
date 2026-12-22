import type {
  FitZoneAppData as Data,
  MembershipPlan,
  GymSettings,
} from "../types";
import { record } from "../data/demo";
export const pkr = (amount: number) =>
  "PKR " +
  (amount / 100).toLocaleString("en-US", {
    minimumFractionDigits: amount % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });
export function paisa(value: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(value))
    throw Error("Use a nonnegative PKR amount with up to two decimal places.");
  const [whole, part = ""] = value.split(".");
  const result = Number(whole + part.padEnd(2, "0"));
  if (!Number.isSafeInteger(result * 12)) throw Error("Amount too large.");
  return result;
}
export const savings = (plan: MembershipPlan, monthly: number) =>
  Math.max(0, monthly * plan.durationMonths - plan.price);
export function calculatePersonalTrainingFee(
  settings: GymSettings,
  months: MembershipPlan["durationMonths"],
  selected = true,
) {
  if (!selected) return 0;
  if (!settings.personalTrainingEnabled)
    throw Error("Personal training unavailable.");
  return settings.personalTrainerMonthlyFee * months;
}
export function ensureAdmission(d: Data, memberId: string) {
  if (!d.members.some((m) => m.id === memberId)) throw Error("Unknown member.");
  let a = d.admissionObligations.find((x) => x.memberId === memberId);
  if (!a) {
    a = {
      ...record(),
      memberId,
      originalFee: d.settings.admissionFeeEnabled ? d.settings.admissionFee : 0,
      waivedAmount: 0,
    };
    d.admissionObligations.push(a);
  }
  return a;
}
export function admissionState(d: Data, memberId: string) {
  const a = d.admissionObligations.find((x) => x.memberId === memberId);
  if (!a) throw Error("Missing admission obligation.");
  const paid = new Map<string, number>();
  for (const p of d.payments)
    if (!p.voidedAt && p.memberId === memberId)
      for (const line of p.allocations)
        paid.set(
          line.invoiceItemId,
          (paid.get(line.invoiceItemId) ?? 0) + line.amount,
        );
  let allocated = 0,
    billed = 0;
  for (const invoice of d.invoices)
    for (const item of invoice.items)
      if (item.type === "admission" && item.admissionObligationId === a.id) {
        const amount = paid.get(item.id) ?? 0;
        allocated += amount;
        if (!invoice.cancelledAt)
          billed += item.netAmount - item.closedAmount - amount;
      }
  const balance = a.originalFee - a.waivedAmount - allocated;
  if (balance < 0 || billed > balance)
    throw Error("Duplicate admission charge.");
  return { allocated, balance, billed, chargeable: balance - billed };
}
export const calculateAdmissionBalance = (d: Data, id: string) =>
  admissionState(d, id).balance;
export function waiveAdmission(d: Data, id: string, reason: string) {
  if (!reason.trim()) throw Error("Enter a waiver reason.");
  const a = ensureAdmission(d, id),
    { balance } = admissionState(d, id);
  if (!balance) throw Error("Admission already settled.");
  for (const invoice of d.invoices)
    if (!invoice.cancelledAt)
      for (const item of invoice.items)
        if (item.admissionObligationId === a.id && item.type === "admission") {
          const paid = d.payments
            .filter((p) => !p.voidedAt && p.invoiceId === invoice.id)
            .flatMap((p) => p.allocations)
            .reduce(
              (sum, x) => sum + (x.invoiceItemId === item.id ? x.amount : 0),
              0,
            );
          item.closedAmount = item.netAmount - paid;
          invoice.updatedAt = new Date().toISOString();
        }
  a.waivedAmount += balance;
  a.waiverReason = reason.trim();
  a.updatedAt = a.waivedAt = new Date().toISOString();
  d.activityLogs.push({
    ...record(),
    action: "waiver",
    entityType: "AdmissionObligation",
    entityId: a.id,
    description: a.waiverReason,
  });
}

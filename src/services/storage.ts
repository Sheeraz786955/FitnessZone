import { admissionState } from "../utils/fees";
import { FitZoneAppData } from "../schemas/models";
import type { FitZoneAppData as Data } from "../types";
import { seed } from "../data/demo";
export const storageLimit = 3 * 1024 * 1024;
export const keys = {
  data: "fitzone_data_v2",
  auth: "fitzone_auth_v2",
  ui: "fitzone_ui_v2",
};
export function validate(value: unknown) {
  const d = FitZoneAppData.parse(value);
  function check(valid: unknown) {
    if (!valid) throw Error("Inconsistent records");
  }
  function unique(list: string[]) {
    check(list.length === new Set(list).size);
  }
  unique([
    ...Object.values(d).flatMap((v) =>
      Array.isArray(v) ? v.map((x) => x.id) : [],
    ),
    d.settings.id,
    ...d.invoices.flatMap((i) => i.items.map((x) => x.id)),
  ]);
  unique(d.plans.map((p) => p.planType));
  unique(d.notifications.map((n) => n.deduplicationKey));
  unique(d.trainerSalaries.map((s) => s.trainerId + s.salaryMonth));
  unique(d.admissionObligations.map((a) => a.memberId));
  const codes = {
    member: d.members.map((x) => x.memberCode),
    trainer: d.trainers.map((x) => x.trainerCode),
    payment: d.payments.map((x) => x.paymentCode),
    receipt: d.payments.map((x) => x.receiptNumber),
    subscription: d.subscriptions.map((x) => x.subscriptionCode),
    request: d.subscriptionRequests.map((x) => x.requestCode),
    invoice: d.invoices.map((x) => x.invoiceNumber),
  };
  for (const key of Object.keys(codes) as (keyof typeof codes)[]) {
    unique(codes[key]);
    check(
      codes[key].every(
        (s) => Number(s.match(/\d+$/)?.[0] ?? 0) <= d.counters[key],
      ),
    );
  }
  const member = (id: string) => d.members.some((x) => x.id === id),
    trainer = (id: string) => d.trainers.some((x) => x.id === id);
  for (const a of d.admissionObligations) check(member(a.memberId));
  for (const s of d.subscriptions) {
    check(
      member(s.memberId) &&
        d.plans.some(
          (x) => x.id === s.planId && x.durationMonths === s.durationMonths,
        ) &&
        d.invoices.some(
          (x) =>
            x.id === s.invoiceId &&
            x.subscriptionId === s.id &&
            x.memberId === s.memberId,
        ),
    );
    if (s.renewedFromId)
      check(
        d.subscriptions.some(
          (x) =>
            x.id === s.renewedFromId && x.memberId === s.memberId && x !== s,
        ),
      );
    if (s.actualStartDate && !s.cancelledAt)
      check(
        !d.subscriptions.some(
          (x) =>
            x !== s &&
            x.memberId === s.memberId &&
            !x.cancelledAt &&
            x.actualStartDate &&
            x.actualStartDate <= s.expiryDate! &&
            x.expiryDate! >= s.actualStartDate!,
        ),
      );
  }
  for (const r of d.subscriptionRequests)
    check(
      d.plans.some((x) => x.id === r.planId) &&
        (!r.preferredTrainerId || trainer(r.preferredTrainerId)) &&
        (!r.approvedSubscriptionId ||
          d.subscriptions.some(
            (x) =>
              x.id === r.approvedSubscriptionId &&
              x.memberId === r.approvedMemberId,
          )),
    );
  unique(
    d.subscriptionRequests.flatMap((r) =>
      r.approvedSubscriptionId ? [r.approvedSubscriptionId] : [],
    ),
  );
  unique(d.trainerAssignments.filter((a) => !a.endedAt).map((a) => a.memberId));
  for (const a of d.trainerAssignments)
    check(
      trainer(a.trainerId) &&
        d.subscriptions.some(
          (s) =>
            s.id === a.subscriptionId &&
            s.memberId === a.memberId &&
            s.personalTrainingEnabled,
        ),
    );
  for (const s of d.trainerSalaries)
    check(
      trainer(s.trainerId) &&
        d.salaryPayments.reduce(
          (sum, p) => sum + (p.salaryId === s.id && !p.voidedAt ? p.amount : 0),
          0,
        ) <= s.netSalary,
    );
  for (const p of d.salaryPayments)
    check(
      d.trainerSalaries.some(
        (s) => s.id === p.salaryId && s.trainerId === p.trainerId,
      ),
    );
  const paid = new Map<string, number>();
  for (const p of d.payments) {
    const inv = d.invoices.find(
      (i) => i.id === p.invoiceId && i.memberId === p.memberId,
    );
    const r = p.receiptSnapshot;
    check(
      inv &&
        r.invoiceNumber === inv.invoiceNumber &&
        r.totalPayable === inv.totalPayable &&
        r.totalPayable -
          (r.closedAmount ?? 0) -
          r.previousPayments -
          p.amount ===
          r.balanceAfterPayment,
    );
    for (const a of p.allocations) {
      check(inv?.items.some((x) => x.id === a.invoiceItemId));
      if (!p.voidedAt)
        paid.set(a.invoiceItemId, (paid.get(a.invoiceItemId) ?? 0) + a.amount);
    }
  }
  for (const i of d.invoices) {
    check(
      d.subscriptions.some(
        (s) =>
          s.id === i.subscriptionId &&
          s.invoiceId === i.id &&
          s.discountAmount === i.totalDiscount &&
          s.membershipFee ===
            i.items.find((x) => x.type === "membership")?.originalAmount &&
          s.personalTrainingFee ===
            (i.items.find((x) => x.type === "personal_training")
              ?.originalAmount ?? 0),
      ),
    );
    unique(i.items.map((x) => x.type));
    for (const x of i.items) {
      check((paid.get(x.id) ?? 0) + x.closedAmount <= x.netAmount);
      if (x.type === "admission")
        check(
          d.admissionObligations.some(
            (a) =>
              a.id === x.admissionObligationId && a.memberId === i.memberId,
          ),
        );
    }
  }
  return d;
}
export const raw = () => localStorage.getItem(keys.data);
function write(d: Data) {
  const result = validate(d);
  for (const a of result.admissionObligations)
    admissionState(result, a.memberId);
  try {
    localStorage.setItem(keys.data, JSON.stringify(result));
  } catch {
    throw Error("Storage full or unavailable. Changes were not saved.");
  }
  return result;
}
export function load() {
  const saved = raw();
  if (saved === null) return write(seed());
  try {
    return validate(JSON.parse(saved));
  } catch {
    throw Error(
      "Invalid or unsupported local data. Original records preserved.",
    );
  }
}
export function save(current: Data, change: (draft: Data) => void) {
  const draft = structuredClone(current);
  change(draft);
  const saved = raw();
  if (!saved || validate(JSON.parse(saved)).revision !== current.revision)
    throw Error("Records changed in another tab. Reload before saving.");
  draft.revision = current.revision + 1;
  draft.updatedAt = new Date().toISOString();
  return write(draft);
}
export function flag(key: "auth" | "ui", value?: boolean) {
  if (value === true) localStorage.setItem(keys[key], "true");
  if (value === false) localStorage.removeItem(keys[key]);
  return localStorage.getItem(keys[key]) === "true";
}
export function downloadRaw() {
  const url = URL.createObjectURL(
      new Blob([raw() ?? ""], { type: "application/json" }),
    ),
    link = document.createElement("a");
  link.href = url;
  link.download = "fitzone-recovery.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
